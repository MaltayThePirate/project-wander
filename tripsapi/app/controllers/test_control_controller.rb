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
