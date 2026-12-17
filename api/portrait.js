const endpoint = require("../stats/read-endpoint.cjs");
module.exports = endpoint("portrait", require("../stats/portrait-model.cjs"));
