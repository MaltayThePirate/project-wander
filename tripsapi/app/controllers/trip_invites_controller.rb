class TripInvitesController < ApplicationController
  before_action :set_trip

  def show
    invite = @trip.trip_invites.find_by(created_by: current_user)
    if invite
      render json: { token: invite.token }
    else
      render json: { error: "Invite not found" }, status: :not_found
    end
  end

  def create
    invite = @trip.trip_invites.find_or_initialize_by(created_by: current_user)
    if invite.persisted?
      invite.regenerate!
    else
      invite.save!
    end

    render json: { token: invite.token }, status: :ok
  end

  private

  def set_trip
    @trip = current_user.trips.find(params[:trip_id])
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  end
end
