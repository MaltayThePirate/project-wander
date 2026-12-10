require "test_helper"

class TestGeocodingStubsTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.create!(
      name: "Test User",
      email: "stub-test-#{SecureRandom.hex(4)}@example.com",
      password: "password123"
    )
    @trip = Trip.create!(name: "Tokyo Trip", start_date: Date.new(2026, 10, 1), end_date: Date.new(2026, 10, 10))
    TripMembership.create!(trip: @trip, user: @user)

    post "/users/sign_in", params: { user: { email: @user.email, password: "password123" } }, as: :json
    @auth_header = response.headers["Authorization"]
  end

  test "places search returns deterministic results without outbound HTTP" do
    get "/places/search",
        params: { q: "Senso-ji Temple" },
        headers: { "Authorization" => @auth_header },
        as: :json

    assert_response :ok
    body = JSON.parse(response.body)
    assert_kind_of Array, body
    assert_equal "test-place-senso-ji-temple", body.first["place_id"]
    assert_equal "Senso-ji Temple", body.first["name"]
  end

  test "places details returns deterministic metadata without outbound HTTP" do
    get "/places/test-place-senso-ji-temple",
        headers: { "Authorization" => @auth_header },
        as: :json

    assert_response :ok
    body = JSON.parse(response.body)
    assert_equal "Senso-ji Temple", body["name"]
    assert body["address"].present?
    assert_in_delta 35.7147651, body["latitude"], 0.001
    assert_in_delta 139.7966553, body["longitude"], 0.001
    assert body["photo_reference"].present?
  end

  test "spot photo returns deterministic PNG image without outbound HTTP" do
    spot = Spot.create!(
      trip: @trip,
      user: @user,
      name: "Senso-ji Temple",
      address: "2-3-1 Asakusa, Taito City, Tokyo",
      location: "POINT(139.7966553 35.7147651)",
      source_provider: "google",
      source_url: "https://www.google.com/maps/place/Senso-ji+Temple/@35.7147651,139.7966553,17z",
      photo_reference: "test-photo-ref"
    )

    get "/trips/#{@trip.id}/spots/#{spot.id}/photo",
        headers: { "Authorization" => @auth_header }

    assert_response :ok
    assert_equal "image/png", response.content_type
    assert response.body.bytesize > 0
  end
end
