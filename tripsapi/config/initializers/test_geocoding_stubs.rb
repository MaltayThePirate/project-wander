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

    SpotsController.class_eval do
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
end
