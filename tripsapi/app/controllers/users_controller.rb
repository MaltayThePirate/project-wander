class UsersController < ApplicationController
  def me
    render json: {
      id: current_user.id,
      name: current_user.name,
      email: current_user.email,
      avatar_url: current_user.try(:avatar_url)
    }
  end
end
