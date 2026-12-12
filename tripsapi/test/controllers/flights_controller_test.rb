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

  test "index returns flights for all trip members with member attribution" do
    alice = User.find_or_create_by!(email: "alice@example.com") { |u| u.name = "Alice" }
    @trip.users << alice unless @trip.users.include?(alice)

    my_flight = @trip.flights.create!(
      user: @user,
      flight_number: "JL001",
      departure_airport: "SFO",
      arrival_airport: "HND",
      departure_time: "2026-10-01T15:30:00Z",
      arrival_time: "2026-10-02T18:00:00Z"
    )
    alice_flight = @trip.flights.create!(
      user: alice,
      flight_number: "NH177",
      departure_airport: "SEA",
      arrival_airport: "HND",
      departure_time: "2026-10-01T12:00:00Z",
      arrival_time: "2026-10-02T14:00:00Z"
    )

    get trip_flights_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    json = JSON.parse(response.body)
    assert_equal 2, json.length

    returned_mine = json.find { |f| f["id"] == my_flight.id }
    returned_alice = json.find { |f| f["id"] == alice_flight.id }

    assert_equal true, returned_mine["is_mine"]
    assert_equal @user.id, returned_mine["user_id"]
    assert_equal @user.name, returned_mine.dig("user", "name")

    assert_equal false, returned_alice["is_mine"]
    assert_equal alice.id, returned_alice["user_id"]
    assert_equal "Alice", returned_alice.dig("user", "name")
  end

  test "cannot update or delete another member's flight" do
    alice = User.find_or_create_by!(email: "alice@example.com") { |u| u.name = "Alice" }
    @trip.users << alice unless @trip.users.include?(alice)

    alice_flight = @trip.flights.create!(
      user: alice,
      flight_number: "NH177",
      departure_airport: "SEA",
      arrival_airport: "HND",
      departure_time: "2026-10-01T12:00:00Z",
      arrival_time: "2026-10-02T14:00:00Z"
    )

    patch trip_flight_url(@trip, alice_flight.id), headers: auth_headers_for(@user), params: {
      flight: { flight_number: "HACKED" }
    }, as: :json
    assert_response :not_found
    assert_equal "NH177", alice_flight.reload.flight_number

    delete trip_flight_url(@trip, alice_flight.id), headers: auth_headers_for(@user), as: :json
    assert_response :not_found
    assert Flight.exists?(alice_flight.id)
  end
end
