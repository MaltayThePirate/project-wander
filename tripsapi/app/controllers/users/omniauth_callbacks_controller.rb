# frozen_string_literal: true

class Users::OmniauthCallbacksController < Devise::OmniauthCallbacksController
  skip_before_action :verify_authenticity_token, raise: false

  def google_oauth2
    handle_omniauth
  end

  def apple
    handle_omniauth
  end

  private

  def handle_omniauth
    auth = request.env["omniauth.auth"]
    frontend_url = ENV.fetch("FRONTEND_URL", "http://localhost:3000")

    unless email_allowed?(auth&.info&.email)
      redirect_to "#{frontend_url}/auth/error?error=not_invited", allow_other_host: true
      return
    end

    user = User.from_omniauth(auth)
    if user.persisted?
      sign_in(user, store: false)
      token = request.env["warden-jwt_auth.token"]
      redirect_to "#{frontend_url}/auth/callback?token=#{token}", allow_other_host: true
    else
      redirect_to "#{frontend_url}/auth/error", allow_other_host: true
    end
  end

  def email_allowed?(email)
    allowed = JSON.parse(ENV.fetch("ALLOWED_EMAILS", "[]")).map { |e| e.to_s.downcase.strip }
    return true if allowed.empty?

    allowed.include?(email.to_s.downcase.strip)
  rescue JSON::ParserError
    false
  end
end
