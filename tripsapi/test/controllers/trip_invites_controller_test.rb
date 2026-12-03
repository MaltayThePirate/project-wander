require "test_helper"

class TripInvitesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.create!(name: "Alice", email: "alice-invite@example.com")
    @other_user = User.create!(name: "Bob", email: "bob-invite@example.com")
    @trip = Trip.create!(name: "Tokyo Trip", start_date: "2026-10-01", end_date: "2026-10-10")
    @trip.users << @user
  end

  test "show returns 404 when user has not created an invite yet" do
    get trip_invite_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :not_found
  end

  test "create generates an invite token and show returns it" do
    post trip_invite_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    token = JSON.parse(response.body)["token"]
    assert_not_nil token

    get trip_invite_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    assert_equal token, JSON.parse(response.body)["token"]
  end

  test "create regenerates token if user already has an invite for the trip" do
    post trip_invite_url(@trip), headers: auth_headers_for(@user), as: :json
    first_token = JSON.parse(response.body)["token"]

    post trip_invite_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    second_token = JSON.parse(response.body)["token"]

    assert_not_equal first_token, second_token
    assert_equal 1, TripInvite.where(trip: @trip, created_by: @user).count
  end

  test "non-member cannot create or view invite for trip" do
    post trip_invite_url(@trip), headers: auth_headers_for(@other_user), as: :json
    assert_response :not_found
  end
end
