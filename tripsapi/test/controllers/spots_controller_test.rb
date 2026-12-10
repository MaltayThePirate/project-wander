require "test_helper"

class SpotsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.first_or_create!(email: "neil@example.com", name: "Neil")
    @other_user = User.create!(name: "Charlie", email: "charlie@example.com")
    @trip = Trip.create!(name: "Kyoto Trip", start_date: "2026-11-01", end_date: "2026-11-05")
    @trip.users << @user

    factory = RGeo::Geographic.spherical_factory(srid: 4326)
    @point = factory.point(135.7681, 35.0116)
  end

  test "should delete spot if owned by current_user and not in day plan" do
    spot = Spot.create!(
      trip: @trip,
      user: @user,
      name: "Kinkaku-ji",
      address: "Kyoto",
      location: @point,
      source_url: "https://maps.google.com/?q=Kinkaku",
      source_provider: "google"
    )

    assert_difference("Spot.count", -1) do
      delete trip_spot_url(@trip, spot), headers: auth_headers_for(@user), as: :json
    end

    assert_response :no_content
  end

  test "should forbid deleting spot if owned by another user" do
    spot = Spot.create!(
      trip: @trip,
      user: @other_user,
      name: "Gion",
      address: "Kyoto",
      location: @point,
      source_url: "https://maps.google.com/?q=Gion",
      source_provider: "google"
    )

    assert_no_difference("Spot.count") do
      delete trip_spot_url(@trip, spot), headers: auth_headers_for(@user), as: :json
    end

    assert_response :forbidden
  end

  test "should prevent deleting spot if in a day plan" do
    spot = Spot.create!(
      trip: @trip,
      user: @user,
      name: "Kinkaku-ji",
      address: "Kyoto",
      location: @point,
      source_url: "https://maps.google.com/?q=Kinkaku",
      source_provider: "google"
    )

    day_plan = DayPlan.create!(trip: @trip, user: @user, date: "2026-11-02")
    DayPlanSpot.create!(day_plan: day_plan, spot: spot, rank: 0)

    assert_no_difference("Spot.count") do
      delete trip_spot_url(@trip, spot), headers: auth_headers_for(@user), as: :json
    end

    assert_response :unprocessable_entity
    json = JSON.parse(response.body)
    assert json["error"].include?("day plan")
  end

  test "should create spot from Google Places payload" do
    category = Category.create!(trip: @trip, name: "Sightseeing", color: "#2B6E6E")

    assert_difference("Spot.count", 1) do
      post trip_spots_url(@trip),
           params: {
             spot: {
               name: "Senso-ji Temple",
               address: "Senso-ji Temple, Tokyo, Japan",
               latitude: 35.7147651,
               longitude: 139.7966553,
               source_url: "https://www.google.com/maps/place/?q=place_id:test-place-senso-ji-temple",
               source_provider: "google",
               photo_reference: "test-photo-ref-test-place-senso-ji-temple",
               note: "Visit early morning",
               category_ids: [ category.id ]
             }
           },
           headers: auth_headers_for(@user),
           as: :json
    end

    assert_response :created
    json = JSON.parse(response.body)
    assert_equal "Senso-ji Temple", json["name"]
    assert_equal "Senso-ji Temple, Tokyo, Japan", json["address"]
    assert_equal "google", json["source_provider"]
    assert_equal "Visit early morning", json["note"]
    assert_equal [ category.id ], json["categories"].map { |c| c["id"] }
  end

  test "should prevent duplicate spot in the same trip" do
    source_url = "https://www.google.com/maps/place/?q=place_id:test-place-senso-ji-temple"
    Spot.create!(
      trip: @trip,
      user: @user,
      name: "Senso-ji Temple",
      address: "Senso-ji Temple, Tokyo, Japan",
      location: @point,
      source_url: source_url,
      source_provider: "google"
    )

    assert_no_difference("Spot.count") do
      post trip_spots_url(@trip),
           params: {
             spot: {
               name: "Senso-ji Temple",
               address: "Senso-ji Temple, Tokyo, Japan",
               latitude: 35.7147651,
               longitude: 139.7966553,
               source_url: source_url,
               source_provider: "google"
             }
           },
           headers: auth_headers_for(@user),
           as: :json
    end

    assert_response :unprocessable_entity
    json = JSON.parse(response.body)
    assert json["errors"].any? { |e| e.include?("already been added") }
  end
end
