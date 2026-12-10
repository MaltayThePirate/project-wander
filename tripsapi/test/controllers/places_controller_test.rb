require "test_helper"

class PlacesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.first_or_create!(email: "neil@example.com", name: "Neil")
  end

  test "search requires authentication" do
    get places_search_url, params: { q: "Senso-ji" }, as: :json
    assert_response :unauthorized
  end

  test "search returns stubbed Google Places results for query" do
    get places_search_url, params: { q: "Senso-ji" }, headers: auth_headers_for(@user), as: :json
    assert_response :ok

    json = JSON.parse(response.body)
    assert_kind_of Array, json
    assert json.any?
    first = json.first
    assert_equal "test-place-senso-ji", first["place_id"]
    assert_equal "Senso-ji", first["name"]
    assert_includes first["address"], "Tokyo, Japan"
  end

  test "search returns empty array for blank query" do
    get places_search_url, params: { q: "" }, headers: auth_headers_for(@user), as: :json
    assert_response :ok
    assert_equal [], JSON.parse(response.body)
  end

  test "show returns stubbed Google Place details for place_id" do
    get place_url("test-place-senso-ji-temple"), headers: auth_headers_for(@user), as: :json
    assert_response :ok

    json = JSON.parse(response.body)
    assert_equal "test-place-senso-ji-temple", json["place_id"]
    assert_equal "Senso-ji Temple", json["name"]
    assert_equal "Senso-ji Temple, Tokyo, Japan", json["address"]
    assert_in_delta 35.7147651, json["latitude"], 0.0001
    assert_in_delta 139.7966553, json["longitude"], 0.0001
    assert json["source_url"].present?
    assert json["photo_reference"].present?
  end

  test "photo returns image for valid photo_reference" do
    get places_photo_url, params: { photo_reference: "test-photo-ref-senso-ji" }, headers: auth_headers_for(@user)
    assert_response :ok
    assert_equal "image/png", response.content_type
  end

  test "photo returns not_found when photo_reference is blank" do
    get places_photo_url, headers: auth_headers_for(@user)
    assert_response :not_found
  end
end
