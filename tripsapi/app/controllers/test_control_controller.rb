class TestControlController < ApplicationController
  skip_before_action :authenticate_user!, raise: false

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
        lat = s[:lat] || 35.6762
        lng = s[:lng] || 139.6503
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

      Array(t[:accommodations]).each do |a|
        lat = a[:lat] || 35.6762
        lng = a[:lng] || 139.6503
        Accommodation.create!(
          trip: trip,
          name: a[:name],
          start_date: a[:start_date],
          end_date: a[:end_date],
          original_address: a[:address] || "Tokyo, Japan",
          location: "POINT(#{lng} #{lat})"
        )
      end

      trip
    end

    render json: {
      members: members.map { |u| { id: u.id, name: u.name, email: u.email } },
      trips: trips.map { |tr| { id: tr.id, name: tr.name, start_date: tr.start_date, end_date: tr.end_date } }
    }, status: :created
  end

  def auth_token
    user = User.find_by!(email: params.require(:email))
    token, = Warden::JWTAuth::UserEncoder.new.call(user, :user, nil)
    render json: { token: token }, status: :ok
  end
end
