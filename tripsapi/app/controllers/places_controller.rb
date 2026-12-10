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
end
