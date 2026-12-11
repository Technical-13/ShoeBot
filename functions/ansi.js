const modData = { ext: 'js', name: 'ansi', type: 'functions' };
const chalk = require( 'chalk' );
const ansi = {
  bold: chalk.bold,
  caution: chalk.bold.yellow,
  dbErr: chalk.bold.cyan.inverse,
  error: chalk.bold.redBright,
  path: chalk.bold.hex( '#FFA500' ),
  persona: chalk.bold.hex( '#FF5555' ),
  success: chalk.bold.greenBright,
  warn: chalk.redBright
};

module.exports = ansi;
