export function getDayContext({ date, accommodations = [], flights = [] }) {
  if (!date) {
    return { accommodations: [], flights: [] };
  }

  const matchingAccommodations = (accommodations || []).filter((acc) => {
    const start = acc?.start_date?.slice(0, 10);
    const end = acc?.end_date?.slice(0, 10);
    return Boolean(start && end && start <= date && date <= end);
  });

  const matchingFlights = (flights || []).filter((flight) => {
    if (!flight?.is_mine) return false;
    const depDate = flight.departure_time?.slice(0, 10);
    const arrDate = flight.arrival_time?.slice(0, 10);
    return depDate === date || arrDate === date;
  });

  return {
    accommodations: matchingAccommodations,
    flights: matchingFlights,
  };
}
