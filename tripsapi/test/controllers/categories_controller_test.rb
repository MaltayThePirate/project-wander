require "test_helper"

class CategoriesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.first_or_create!(name: "Neil", email: "neil@example.com")
    @trip = Trip.create!(name: "Tokyo Trip", start_date: "2026-10-01", end_date: "2026-10-10")
    @trip.users << @user unless @trip.users.include?(@user)
  end

  test "should list categories for a trip" do
    get trip_categories_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    json = JSON.parse(response.body)
    assert_kind_of Array, json
  end

  test "should create, update color, and delete a category" do
    post trip_categories_url(@trip), headers: auth_headers_for(@user), params: {
      category: { name: "Karaoke", color: "#ff5733" }
    }, as: :json

    assert_response :created
    created = JSON.parse(response.body)
    assert_equal "Karaoke", created["name"]
    assert_equal "#ff5733", created["color"]

    patch trip_category_url(@trip, created["id"]), headers: auth_headers_for(@user), params: {
      category: { color: "#1d4ed8" }
    }, as: :json

    assert_response :success
    updated = JSON.parse(response.body)
    assert_equal "Karaoke", updated["name"]
    assert_equal "#1d4ed8", updated["color"]

    # Verify persisted on subsequent GET
    get trip_categories_url(@trip), headers: auth_headers_for(@user), as: :json
    assert_response :success
    listed = JSON.parse(response.body).find { |c| c["id"] == created["id"] }
    assert_equal "#1d4ed8", listed["color"]

    delete trip_category_url(@trip, created["id"]), headers: auth_headers_for(@user), as: :json
    assert_response :no_content
  end
end
