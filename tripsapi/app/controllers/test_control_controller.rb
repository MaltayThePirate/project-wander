class TestControlController < ApplicationController
  skip_before_action :authenticate_user!, raise: false

  DEFAULT_LAT = 35.6762
  DEFAULT_LNG = 139.6503

  def reset
    conn = ActiveRecord::Base.connection
    excluded = %w[schema_migrations ar_internal_metadata spatial_ref_sys]
    tables = conn.tables - excluded
    if tables.any?
      quoted = tables.map { |t| conn.quote_table_name(t) }.join(", ")
      conn.execute("TRUNCATE TABLE #{quoted} RESTART IDENTITY CASCADE")
    end
    head :no_content
  end

  def seed
    members = Array(params[:members]).map do |m|
      User.create!(name: m[:name], email: m[:email])
    end

    trips = Array(params[:trips]).map do |t|
      trip = Trip.create!(
        name: t[:name],
        start_date: t[:start_date],
        end_date: t[:end_date]
      )
      Array(t[:member_emails]).each do |email|
        user = User.find_by!(email: email)
        TripMembership.create!(trip: trip, user: user)
      end

      Array(t[:spots]).each do |s|
        user = User.find_by!(email: s[:member_email] || t[:member_emails]&.first)
        lat = s[:lat] || s[:latitude] || DEFAULT_LAT
        lng = s[:lng] || s[:longitude] || DEFAULT_LNG
        spot = Spot.create!(
          trip: trip,
          user: user,
          name: s[:name],
          source_url: s[:source_url] || "https://maps.google.com/?q=#{lat},#{lng}&name=#{CGI.escape(s[:name])}",
          source_provider: s[:source_provider] || "google",
          location: "POINT(#{lng} #{lat})",
          address: s[:address]
        )
        Array(s[:category_names]).each do |cat_name|
          category = trip.categories.find_or_create_by!(name: cat_name) do |c|
            c.color = "#2B6E6E"
          end
          spot.categories << category unless spot.categories.include?(category)
        end
      end

      Array(t[:day_plans]).each do |dp|
        user = User.find_by!(email: dp[:member_email] || t[:member_emails]&.first)
        day_plan = DayPlan.find_or_create_by!(trip: trip, user: user, date: dp[:date])
        Array(dp[:spot_names]).each_with_index do |spot_name, idx|
          spot = trip.spots.find_by!(name: spot_name)
          day_plan.day_plan_spots.find_or_create_by!(spot: spot) { |dps| dps.rank = idx }
        end
      end

      Array(t[:accommodations]).each do |a|
        create_accommodation!(trip, a)
      end

      trip
    end

    flights = Array(params[:flights]).map do |f|
      trip = Trip.find_by!(name: f[:trip_name])
      user = User.find_by!(email: f[:user_email])
      Flight.create!(
        trip: trip,
        user: user,
        flight_number: f[:flight_number],
        departure_airport: f[:departure_airport],
        arrival_airport: f[:arrival_airport],
        departure_time: f[:departure_time],
        arrival_time: f[:arrival_time]
      )
    end

    accommodations = Array(params[:accommodations]).map do |a|
      trip = Trip.find_by!(name: a[:trip_name])
      create_accommodation!(trip, a)
    end

    render json: {
      members: members.map { |u| { id: u.id, name: u.name, email: u.email } },
      trips: trips.map { |tr| { id: tr.id, name: tr.name, start_date: tr.start_date, end_date: tr.end_date } },
      flights: flights.map { |fl| { id: fl.id, flight_number: fl.flight_number } },
      accommodations: accommodations.map { |ac| { id: ac.id, name: ac.name } }
    }, status: :created
  end

  def auth_token
    user = User.find_by!(email: params.require(:email))
    token, = Warden::JWTAuth::UserEncoder.new.call(user, :user, nil)
    render json: { token: token }, status: :ok
  end

  private

  def create_accommodation!(trip, a)
    lat = (a.key?(:lat) || a.key?(:latitude)) ? (a[:lat] || a[:latitude]) : DEFAULT_LAT
    lng = (a.key?(:lng) || a.key?(:longitude)) ? (a[:lng] || a[:longitude]) : DEFAULT_LNG
    Accommodation.create!(
      trip: trip,
      name: a[:name],
      start_date: a[:start_date],
      end_date: a[:end_date],
      address: a[:address] || "Tokyo, Japan",
      latitude: lat,
      longitude: lng
    )
  end
end
