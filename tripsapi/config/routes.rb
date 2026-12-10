Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  devise_for :users,
    controllers: { omniauth_callbacks: "users/omniauth_callbacks" },
    skip: [:registrations, :passwords],   # sessions no longer skipped
    defaults: { format: :json }

  get "users/me", to: "users#me"

  get "places/search", to: "places#search", as: :places_search
  get "places/photo", to: "places#photo", as: :places_photo
  get "places/:place_id", to: "places#show", as: :place

  resources :trips, only: [ :index, :create, :show, :update ] do
    resources :spots, only: [ :index, :create, :update, :destroy ] do
      member do
        get :photo
      end
    end
    resources :categories, only: [ :index, :create, :update, :destroy ]
    resources :flights, only: [ :index, :create, :update, :destroy ]
    resources :accommodations, only: [ :index, :create, :update, :destroy ]
    get "invite", to: "trip_invites#show"
    post "invite", to: "trip_invites#create"
    get "day-plans/:member_id", to: "day_plans#index", as: :trip_day_plans_index, constraints: { member_id: /\d+/ }
    get "day-plans/:member_id/:date", to: "day_plans#show", as: :trip_day_plan, constraints: { date: /\d{4}-\d{2}-\d{2}/ }
    put "day-plans/:member_id/:date", to: "day_plans#update", as: :update_trip_day_plan, constraints: { date: /\d{4}-\d{2}-\d{2}/ }
  end

  get "invites/trips/:token", to: "invites/trips#show"
  post "invites/trips/:token/accept", to: "invites/trips#accept"

  # Defines the root path route ("/")
  # root "posts#index"

  if Rails.env.test?
    post "test/reset", to: "test_control#reset"
    post "test/seed", to: "test_control#seed"
    post "test/auth/token", to: "test_control#auth_token"
  end
end
