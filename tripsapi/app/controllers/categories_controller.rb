class CategoriesController < ApplicationController
  def index
    trip = Trip.find(params[:trip_id])
    render json: trip.categories.map { |c| category_json(c) }
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  end

  def create
    trip = Trip.find(params[:trip_id])
    category = trip.categories.new(category_params)

    if category.save
      render json: category_json(category), status: :created
    else
      render json: { errors: category.errors.full_messages }, status: :unprocessable_entity
    end
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Trip not found" }, status: :not_found
  end

  def update
    trip = Trip.find(params[:trip_id])
    category = trip.categories.find(params[:id])

    if category.update(category_params)
      render json: category_json(category)
    else
      render json: { errors: category.errors.full_messages }, status: :unprocessable_entity
    end
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Not found" }, status: :not_found
  end

  def destroy
    trip = Trip.find(params[:trip_id])
    category = trip.categories.find(params[:id])
    category.destroy
    head :no_content
  rescue ActiveRecord::RecordNotFound
    render json: { error: "Not found" }, status: :not_found
  end

  private

  def category_params
    params.require(:category).permit(:name, :color)
  end

  def category_json(category)
    { id: category.id, name: category.name, color: category.color }
  end
end
