class CreateTripInvites < ActiveRecord::Migration[8.0]
  def change
    create_table :trip_invites do |t|
      t.references :trip, null: false, foreign_key: true
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.string :token, null: false

      t.timestamps
    end

    add_index :trip_invites, :token, unique: true
    add_index :trip_invites, [ :trip_id, :created_by_id ], unique: true
  end
end
