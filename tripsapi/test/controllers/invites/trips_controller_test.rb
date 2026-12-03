require "test_helper"

module Invites
  class TripsControllerTest < ActionDispatch::IntegrationTest
    setup do
      @owner = User.create!(name: "Alice", email: "alice-accept@example.com")
      @joiner = User.create!(name: "Bob", email: "bob-accept@example.com")
      @trip = Trip.create!(name: "Tokyo Trip", start_date: "2026-10-01", end_date: "2026-10-10")
      @trip.users << @owner
      @invite = TripInvite.create!(trip: @trip, created_by: @owner)
    end

    test "show returns trip preview without authentication" do
      get "/invites/trips/#{@invite.token}", as: :json
      assert_response :success
      json = JSON.parse(response.body)
      assert_equal @trip.id, json.dig("trip", "id")
      assert_equal "Tokyo Trip", json.dig("trip", "name")
      assert_equal "2026-10-01", json.dig("trip", "start_date")
      assert_equal "2026-10-10", json.dig("trip", "end_date")
    end

    test "show returns 404 for invalid token" do
      get "/invites/trips/nonexistent-token", as: :json
      assert_response :not_found
    end

    test "accept requires authentication" do
      post "/invites/trips/#{@invite.token}/accept", as: :json
      assert_response :unauthorized
    end

    test "accept adds user to trip and is idempotent" do
      assert_difference -> { TripMembership.where(trip: @trip, user: @joiner).count }, 1 do
        post "/invites/trips/#{@invite.token}/accept", headers: auth_headers_for(@joiner), as: :json
        assert_response :success
        assert_equal @trip.id, JSON.parse(response.body)["trip_id"]
      end

      assert_no_difference -> { TripMembership.where(trip: @trip, user: @joiner).count } do
        post "/invites/trips/#{@invite.token}/accept", headers: auth_headers_for(@joiner), as: :json
        assert_response :success
        assert_equal @trip.id, JSON.parse(response.body)["trip_id"]
      end
    end

    test "accept returns 404 for invalid token" do
      post "/invites/trips/nonexistent-token/accept", headers: auth_headers_for(@joiner), as: :json
      assert_response :not_found
    end
  end
end
