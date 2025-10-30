'use strict';

const DiamondContract = require('./lib/diamondContract');

console.info('[Chaincode] Loaded DiamondContract type:', typeof DiamondContract);

module.exports.DiamondContract = DiamondContract;
module.exports.contracts = [DiamondContract];