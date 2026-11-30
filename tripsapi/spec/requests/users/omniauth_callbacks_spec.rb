# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Users::OmniauthCallbacks", type: :request do
  before do
    OmniAuth.config.test_mode = true
  end

  after do
    OmniAuth.config.test_mode = false
    OmniAuth.config.mock_auth[:google_oauth2] = nil
  end

  def mock_google_auth(email)
    OmniAuth.config.mock_auth[:google_oauth2] = OmniAuth::AuthHash.new(
      provider: "google_oauth2",
      uid: "123456",
      info: {
        email: email,
        name: "Test User"
      }
    )
  end

  describe "GET /users/auth/google_oauth2/callback" do
    around do |example|
      original = ENV["ALLOWED_EMAILS"]
      example.run
    ensure
      ENV["ALLOWED_EMAILS"] = original
    end

    it "allows sign in when email is in ALLOWED_EMAILS (case-insensitive)" do
      ENV["ALLOWED_EMAILS"] = '["Friend@Gmail.com"]'
      mock_google_auth("friend@gmail.com")

      expect {
        get "/users/auth/google_oauth2/callback"
      }.to change(User, :count).by(1)

      expect(response).to have_http_status(:found)
      expect(response.location).to include("/auth/callback?token=")
    end

    it "rejects sign in when email is not in ALLOWED_EMAILS" do
      ENV["ALLOWED_EMAILS"] = '["friend@gmail.com"]'
      mock_google_auth("stranger@gmail.com")

      expect {
        get "/users/auth/google_oauth2/callback"
      }.not_to change(User, :count)

      expect(response).to have_http_status(:found)
      expect(response.location).to end_with("/auth/error?error=not_invited")
    end

    it "rejects sign in when ALLOWED_EMAILS is empty" do
      ENV["ALLOWED_EMAILS"] = "[]"
      mock_google_auth("anyone@gmail.com")

      expect {
        get "/users/auth/google_oauth2/callback"
      }.not_to change(User, :count)

      expect(response).to have_http_status(:found)
      expect(response.location).to end_with("/auth/error?error=not_invited")
    end
  end
end
