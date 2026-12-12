require "test_helper"

class FlightsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.first_or_create!(name: "Neil", email: "neil@example.com")
    @trip = Trip.create!(name: "Tokyo Trip", start_date: "2026-10-01", end_date: "2026-10-10")
    @trip.users << @user unless @trip.users.include?(@user)
  end

  test "should list flights when none created" do
    get trip_flights_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    json = JSON.parse(response.body)
    assert_equal [], json
  end

  test "should create, update, and delete a flight" do
    post trip_flights_url(@trip), headers: auth_headers_for(@user), params: {
      flight: {
        flight_number: "JL001",
        departure_airport: "SFO",
        arrival_airport: "HND",
        departure_time: "2026-10-01T15:30:00Z",
        arrival_time: "2026-10-02T18:00:00Z"
      }
    }, as: :json

    assert_response :created
    json = JSON.parse(response.body)
    assert_equal "JL001", json["flight_number"]
    assert_equal "SFO", json["departure_airport"]
    assert_equal "HND", json["arrival_airport"]

    patch trip_flight_url(@trip, json["id"]), headers: auth_headers_for(@user), params: {
      flight: {
        flight_number: "JL003",
        departure_airport: "LAX"
      }
    }, as: :json

    assert_response :success
    json_updated = JSON.parse(response.body)
    assert_equal "JL003", json_updated["flight_number"]
    assert_equal "LAX", json_updated["departure_airport"]

    delete trip_flight_url(@trip, json["id"]), headers: auth_headers_for(@user), as: :json
    assert_response :no_content
  end
end
