require "net/http"

class PlacesController < ApplicationController
  def search
    results = Geocoding::GooglePlaces.search(
      params[:q],
      lat: params[:lat],
      lng: params[:lng],
      radius: params[:radius]
    )
    render json: results, status: :ok
  rescue Geocoding::Error => e
    render json: { error: e.message }, status: :unprocessable_entity
  end

  def show
    details = Geocoding::GooglePlaces.details(params[:place_id])
    render json: details, status: :ok
  rescue Geocoding::Error => e
    render json: { error: e.message }, status: :unprocessable_entity
  end

  def photo
    photo_ref = params[:photo_reference]
    return head :not_found if photo_ref.blank?

    response = fetch_google_photo(photo_ref)
    if response.is_a?(Net::HTTPRedirection)
      image_response = Net::HTTP.get_response(URI(response["location"]))
      send_data image_response.body, type: image_response["content-type"], disposition: "inline"
    elsif response.is_a?(Net::HTTPSuccess)
      send_data response.body, type: response["content-type"], disposition: "inline"
    else
      head :bad_gateway
    end
  end

  private

  def fetch_google_photo(photo_reference)
    uri = URI("https://maps.googleapis.com/maps/api/place/photo")
    uri.query = URI.encode_www_form(
      maxwidth: 400,
      photo_reference: photo_reference,
      key: Rails.application.credentials.google_maps[:geocoding_api_key]
    )
    Net::HTTP.get_response(uri)
  end
end
