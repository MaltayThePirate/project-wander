class TripInvite < ApplicationRecord
  belongs_to :trip
  belongs_to :created_by, class_name: "User"

  validates :token, presence: true, uniqueness: true
  validates :created_by_id, uniqueness: { scope: :trip_id }

  before_validation :generate_token, on: :create

  def self.generate_unique_token
    loop do
      candidate = SecureRandom.urlsafe_base64(16)
      break candidate unless exists?(token: candidate)
    end
  end

  def regenerate!
    update!(token: self.class.generate_unique_token)
  end

  private

  def generate_token
    self.token ||= self.class.generate_unique_token
  end
end
