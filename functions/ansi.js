const modData = { ext: 'js', name: 'ansi', type: 'functions' };
const chalk = require( 'chalk' );
const ansi = {
  bold: chalk.bold,
  caution: chalk.bold.yellow,
  dbErr: chalk.bold.cyan.inverse,
  error: chalk.bold.redBright,
  fatal: chalk.bold.yellow.bgRedBright,
  network: chalk.bold.cyan,
  path: chalk.bold.hex( '#FFA500' ),
  persona: chalk.bold.hex( '#FF5555' ),
  success: chalk.bold.greenBright,
  v: [
    chalk.bold.hex( '#006B3D' ),
    chalk.bold.hex( '#639754' ),
    chalk.bold.hex( '#7BB662' ),
    chalk.bold.hex( '#FFD301' ),
    chalk.bold.hex( '#E03C32' ),
    chalk.bold.hex( '#D61F1F' )
  ],
  warn: chalk.redBright
};

module.exports = ansi;
