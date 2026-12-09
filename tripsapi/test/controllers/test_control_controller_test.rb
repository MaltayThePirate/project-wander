require "test_helper"

class TestControlControllerTest < ActionDispatch::IntegrationTest
  test "POST /test/reset clears database records" do
    user = User.create!(name: "Temp User", email: "temp@example.com")
    trip = Trip.create!(name: "Temp Trip", start_date: Date.today, end_date: Date.today + 1)
    TripMembership.create!(trip: trip, user: user)

    post "/test/reset"

    assert_response :no_content
    assert_equal 0, User.count
    assert_equal 0, Trip.count
    assert_equal 0, TripMembership.count
  end

  test "POST /test/seed creates members and trips" do
    post "/test/reset"
    assert_response :no_content

    post "/test/seed", params: {
      members: [
        { name: "Alice", email: "alice@example.com" },
        { name: "Bob", email: "bob@example.com" }
      ],
      trips: [
        { name: "Tokyo", start_date: "2026-10-01", end_date: "2026-10-10", member_emails: [ "alice@example.com" ] }
      ]
    }, as: :json

    assert_response :created
    body = JSON.parse(response.body)
    assert_equal 2, body["members"].length
    assert_equal 1, body["trips"].length
    assert_equal "alice@example.com", body["members"].first["email"]
    assert_equal "Tokyo", body["trips"].first["name"]
    assert_equal 1, Trip.find_by!(name: "Tokyo").users.count
  end

  test "POST /test/auth/token mints a valid Devise JWT for a seeded member" do
    post "/test/reset"
    user = User.create!(name: "Alice", email: "alice@example.com")

    post "/test/auth/token", params: { email: user.email }, as: :json

    assert_response :ok
    body = JSON.parse(response.body)
    token = body["token"]
    assert token.present?

    get "/trips", headers: { "Authorization" => "Bearer #{token}" }
    assert_response :ok
    trips = JSON.parse(response.body)
    assert_kind_of Array, trips
  end
end
