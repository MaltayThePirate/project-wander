require "net/http"
require "json"

module Geocoding
  class GooglePlaces
    AUTOCOMPLETE_URL = "https://maps.googleapis.com/maps/api/place/autocomplete/json"
    DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json"

    def self.search(query, lat: nil, lng: nil, radius: nil)
      return [] if query.blank?

      api_key = ENV.fetch("GOOGLE_PLACES_API_KEY") { ENV["GOOGLE_MAPS_API_KEY"] }
      raise Geocoding::Error, "GOOGLE_PLACES_API_KEY is not configured" if api_key.blank?

      uri = URI(AUTOCOMPLETE_URL)
      params = { input: query.to_s.strip, key: api_key }
      if lat.present? && lng.present?
        params[:location] = "#{lat},#{lng}"
        params[:radius] = (radius.presence || 50_000).to_i
      end
      uri.query = URI.encode_www_form(params)

      response = Net::HTTP.get_response(uri)
      raise Geocoding::Error, "Google Places API returned #{response.code}" unless response.is_a?(Net::HTTPSuccess)

      data = JSON.parse(response.body)
      unless %w[OK ZERO_RESULTS].include?(data["status"])
        raise Geocoding::Error, "Google Places API status: #{data['status']}"
      end

      (data["predictions"] || []).map do |prediction|
        structured = prediction["structured_formatting"] || {}
        {
          place_id: prediction["place_id"],
          name: structured["main_text"].presence || prediction["description"],
          address: structured["secondary_text"].presence || prediction["description"],
          description: prediction["description"]
        }
      end
    end

    def self.details(place_id)
      raise Geocoding::Error, "place_id is required" if place_id.blank?

      api_key = ENV.fetch("GOOGLE_PLACES_API_KEY") { ENV["GOOGLE_MAPS_API_KEY"] }
      raise Geocoding::Error, "GOOGLE_PLACES_API_KEY is not configured" if api_key.blank?

      uri = URI(DETAILS_URL)
      uri.query = URI.encode_www_form(
        place_id: place_id,
        fields: "place_id,name,formatted_address,geometry,photos,url",
        key: api_key
      )

      response = Net::HTTP.get_response(uri)
      raise Geocoding::Error, "Google Places API returned #{response.code}" unless response.is_a?(Net::HTTPSuccess)

      data = JSON.parse(response.body)
      raise Geocoding::Error, "Google Places API status: #{data['status']}" unless data["status"] == "OK"

      result = data["result"] || {}
      loc = result.dig("geometry", "location") || {}
      photo_ref = result.dig("photos", 0, "photo_reference")

      {
        place_id: result["place_id"] || place_id,
        name: result["name"],
        address: result["formatted_address"],
        latitude: loc["lat"],
        longitude: loc["lng"],
        source_url: result["url"].presence || "https://www.google.com/maps/place/?q=place_id:#{place_id}",
        photo_reference: photo_ref
      }
    end
  end
end
