// customSign.cjs
exports.default = async function(configuration) {
  console.log(`Bypassing signtool for: ${configuration.path}`);
};
