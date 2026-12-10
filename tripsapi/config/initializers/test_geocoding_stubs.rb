# Stub outbound Google/Apple Maps geocoding and Place Photo HTTP calls
# strictly in the Rails test environment so Spot & E2E tests run deterministically offline.
if Rails.env.test?
  require "base64"
  require "net/http"

  DEFAULT_LAT = 35.6762
  DEFAULT_LNG = 139.6503

  Rails.application.config.to_prepare do
    Geocoding::GoogleMaps.class_eval do
      def self.geocode(url)
        uri = URI.parse(url.to_s)
        raise Geocoding::Error, "invalid Google Maps URL" unless uri.host.present?

        lat = 35.7147651
        lng = 139.7966553
        if (match = url.to_s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))
          lat = match[1].to_f
          lng = match[2].to_f
        end

        name = extract_query(url.to_s)
        if name.blank? && (place_match = url.to_s.match(%r{/place/([^/@?]+)}))
          name = CGI.unescape(place_match[1]).tr("+", " ")
        end

        raise Geocoding::Error, "could not extract a place from this Google Maps link" if name.blank?

        Geocoding::Result.new(
          name: name,
          address: "#{name}, Tokyo, Japan",
          latitude: lat,
          longitude: lng,
          photo_reference: "test-photo-ref-#{name.parameterize}"
        )
      rescue URI::InvalidURIError
        raise Geocoding::Error, "invalid Google Maps URL"
      end

      def self.geocode_address(address_str)
        return nil if address_str.blank?

        Geocoding::Result.new(
          name: address_str,
          address: address_str,
          latitude: DEFAULT_LAT,
          longitude: DEFAULT_LNG,
          photo_reference: nil
        )
      end
    end

    Geocoding::AppleMaps.class_eval do
      def self.geocode(url)
        uri = URI.parse(url.to_s)
        raise Geocoding::Error, "invalid Apple Maps URL" unless uri.host.present?

        params = CGI.parse(uri.query.to_s)
        name = params["q"]&.first || params["address"]&.first
        raise Geocoding::Error, "could not extract a place from this Apple Maps link" if name.blank?

        Geocoding::Result.new(
          name: name,
          address: "#{name}, Tokyo, Japan",
          latitude: DEFAULT_LAT,
          longitude: DEFAULT_LNG,
          photo_reference: nil
        )
      rescue URI::InvalidURIError
        raise Geocoding::Error, "invalid Apple Maps URL"
      end
    end

    [SpotsController, PlacesController].each do |ctrl|
      ctrl.class_eval do
        private

        def fetch_google_photo(_photo_reference)
          png_bytes = Base64.decode64(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
          )
          res = Net::HTTPOK.new("1.1", "200", "OK")
          res["content-type"] = "image/png"
          res.instance_variable_set(:@body, png_bytes)
          res.instance_variable_set(:@read, true)
          res
        end
      end
    end

    Geocoding::GooglePlaces.class_eval do
      KNOWN_TEST_PLACES = {
        "test-place-senso-ji-temple" => {
          name: "Senso-ji Temple",
          address: "Senso-ji Temple, Tokyo, Japan",
          latitude: 35.7147651,
          longitude: 139.7966553
        },
        "test-place-tokyo-tower" => {
          name: "Tokyo Tower",
          address: "Tokyo Tower, Tokyo, Japan",
          latitude: 35.6585805,
          longitude: 139.7454329
        },
        "test-place-eiffel-tower" => {
          name: "Eiffel Tower",
          address: "Champ de Mars, Paris, France",
          latitude: 48.8583701,
          longitude: 2.2944813
        }
      }.freeze

      def self.search(query, lat: nil, lng: nil, radius: nil)
        q = query.to_s.strip
        return [] if q.blank? || q.downcase.include?("no-results")

        slug = q.parameterize
        place_id = "test-place-#{slug}"

        downcased = q.downcase
        matches = KNOWN_TEST_PLACES.select do |_id, place|
          place[:name].downcase.include?(downcased) || place[:address].downcase.include?(downcased)
        end

        if matches.size > 1 || KNOWN_TEST_PLACES.key?(place_id)
          ordered = if lat.present? && lng.present?
            bias_lat = lat.to_f
            bias_lng = lng.to_f
            matches.sort_by do |_id, place|
              (place[:latitude] - bias_lat)**2 + (place[:longitude] - bias_lng)**2
            end
          else
            matches.to_a
          end

          return ordered.map do |place_id, place|
            {
              place_id: place_id,
              name: place[:name],
              address: place[:address],
              description: place[:address]
            }
          end
        end

        [
          {
            place_id: place_id,
            name: q,
            address: "#{q}, Tokyo, Japan",
            description: "#{q}, Tokyo, Japan"
          }
        ]
      end

      def self.details(place_id)
        raise Geocoding::Error, "place_id is required" if place_id.blank?

        known = KNOWN_TEST_PLACES[place_id]
        name = known ? known[:name] : place_id.sub(/\Atest-place-/, "").tr("-", " ").titleize
        address = known ? known[:address] : "#{name}, Tokyo, Japan"
        latitude = known ? known[:latitude] : 35.7147651
        longitude = known ? known[:longitude] : 139.7966553

        {
          place_id: place_id,
          name: name,
          address: address,
          latitude: latitude,
          longitude: longitude,
          source_url: "https://www.google.com/maps/place/?q=place_id:#{place_id}",
          photo_reference: "test-photo-ref-#{place_id}"
        }
      end
    end
  end
end
