require "net/http"

class SpotsController < ApplicationController
  def index
    trip = Trip.find(params[:trip_id])
    render json: trip.spots.map { |s| spot_json(s) }
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  end

  def preview
    Trip.find(params[:trip_id])
    url = params[:source_url].presence || params.dig(:spot, :source_url)

    provider = Spot.detect_provider(url)
    if provider == :unknown
      return render json: { error: "Unable to find the spot. The link must be a Google Maps link" },
                    status: :unprocessable_entity
    end

    result = case provider
    when :google then Geocoding::GoogleMaps.geocode(url)
    when :apple then Geocoding::AppleMaps.geocode(url)
    end

    render json: {
      name: result.name,
      address: result.address,
      latitude: result.latitude,
      longitude: result.longitude,
      photo_reference: result.photo_reference,
      source_url: url
    }, status: :ok
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  rescue Geocoding::Error => e
    render json: { error: "Unable to find the spot. The link must be a Google Maps link" },
           status: :unprocessable_entity
  end

  def create
    trip = Trip.find(params[:trip_id])
    url = spot_params[:source_url]

    provider = Spot.detect_provider(url)
    if provider == :unknown
      return render json: { error: "Not a recognized Google or Apple Maps link" },
                     status: :unprocessable_entity
    end

    result = case provider
    when :google then Geocoding::GoogleMaps.geocode(url)
    when :apple then Geocoding::AppleMaps.geocode(url)
    end

    spot = trip.spots.new(
      user: current_user,
      name: result.name,
      address: result.address,
      source_url: url,
      source_provider: provider.to_s,
      note: spot_params[:note],
      photo_reference: result.photo_reference,
      location: RGeo::Geographic.spherical_factory(srid: 4326)
                  .point(result.longitude, result.latitude)
    )

    if spot.save
      spot.category_ids = spot_params[:category_ids] || []
      render json: spot_json(spot), status: :created
    else
      render json: { errors: spot.errors.full_messages }, status: :unprocessable_entity
    end
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  rescue Geocoding::Error => e
    render json: { error: "Could not geocode that link: #{e.message}" },
           status: :unprocessable_entity
  end

  def photo
    spot = Trip.find(params[:trip_id]).spots.find(params[:id])
    return head :not_found if spot.photo_reference.blank?

    response = fetch_google_photo(spot.photo_reference)

    if response.code == "400" && spot.source_provider == "google" && spot.source_url.present?
      result = Geocoding::GoogleMaps.geocode(spot.source_url)
      if result&.photo_reference.present?
        spot.update(photo_reference: result.photo_reference)
        response = fetch_google_photo(spot.photo_reference)
      end
    end

    if response.is_a?(Net::HTTPRedirection)
      # Google's Photo endpoint responds with a redirect to the actual image
      image_response = Net::HTTP.get_response(URI(response["location"]))
      send_data image_response.body, type: image_response["content-type"], disposition: "inline"
    elsif response.is_a?(Net::HTTPSuccess)
      send_data response.body, type: response["content-type"], disposition: "inline"
    else
      Rails.logger.warn("Google Place Photo failed (#{response.code}): #{response.body}")
      head :bad_gateway
    end
  rescue ActiveRecord::RecordNotFound
    head :not_found
  end

  def update
    trip = Trip.find(params[:trip_id])
    spot = trip.spots.find(params[:id])
    if spot.update(spot_params.slice(:note, :category_ids))
      render json: spot_json(spot)
    else
      render json: { errors: spot.errors.full_messages }, status: :unprocessable_entity
    end
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Spot not found" }, status: :not_found
  end

  def destroy
    trip = Trip.find(params[:trip_id])
    spot = trip.spots.find(params[:id])

    if spot.user_id != current_user.id
      return render json: { error: "You can only delete spots you added" }, status: :forbidden
    end

    if spot.day_plan_spots.exists?
      return render json: { error: "Cannot delete a spot that is currently included in a day plan" }, status: :unprocessable_entity
    end

    spot.destroy
    head :no_content
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip or spot not found" }, status: :not_found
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

  def spot_params
    params.require(:spot).permit(:source_url, :note, category_ids: [])
  end

  def spot_json(spot)
    {
      id: spot.id,
      trip_id: spot.trip_id,
      name: spot.name,
      address: spot.address,
      latitude: spot.latitude,
      longitude: spot.longitude,
      source_provider: spot.source_provider,
      source_url: spot.source_url,
      note: spot.note,
      owner_id: spot.user_id,
      categories: spot.categories.map { |c| { id: c.id, name: c.name, color: c.color } }
    }
  end
end
