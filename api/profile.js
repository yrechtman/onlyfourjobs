const endpoint = require("../stats/read-endpoint.cjs");
module.exports = endpoint("profile", require("../stats/profile-model.cjs"));
