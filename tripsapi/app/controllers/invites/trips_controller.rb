module Invites
  class TripsController < ApplicationController
    skip_before_action :authenticate_user!, only: [ :show ]

    def show
      invite = TripInvite.includes(:trip).find_by(token: params[:token])
      if invite
        trip = invite.trip
        render json: {
          trip: {
            id: trip.id,
            name: trip.name,
            start_date: trip.start_date,
            end_date: trip.end_date
          }
        }
      else
        render json: { error: "Invite not found" }, status: :not_found
      end
    end

    def accept
      invite = TripInvite.find_by(token: params[:token])
      return render json: { error: "Invite not found" }, status: :not_found unless invite

      TripMembership.find_or_create_by!(trip: invite.trip, user: current_user)
      render json: { trip_id: invite.trip_id }, status: :ok
    end
  end
end
