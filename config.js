// Adjust these defaults to tune scoring without changing game logic.
module.exports = {
  scoring: {
    // If the bidding team reaches its bid: award this many points per trick won.
    madeBidPointsPerTrick: 1,
    // If it misses: subtract this many points per trick it fell short.
    failedBidPenaltyPerTrickShort: 1,
    // Optional bonus per claimed set (two consecutive tricks by the same player).
    pointsPerSet: 0
  },
  maxPlayers: 4,
  roomCodeLength: 5
};