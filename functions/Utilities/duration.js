const modData = { ext: 'js', group: 'Utilities', name: 'duration', type: 'functions' };
const buildPath = require( './buildPath.js' );
const isPlainObject = value => {
  if ( value === null || typeof value !== 'object' ) { return false; }
  const proto = Object.getPrototypeOf( value );
  return proto === Object.prototype || proto === null;
};
const modPath = buildPath( modData );
const defaultUnits = { getXs: false, getYrs: false, getMos: false, getWks: false, getDays: true, getHrs: true, getMins: true, getSecs: false, getMs: false };

/**
 * Formats a duration in milliseconds into a human-readable, natural-language string.
 * Supports type-shifting signatures for flexible parameter handling and strict defensive validation.
 *
 * @param { number }                             ms - The total duration in milliseconds to be evaluated.
 * @param { Object }  [ getUnits         =     {} ] - The configuration object to toggle time-unit outputs.
 * @param { boolean } [ getUnits.getXs   =  false ] - Include decades in the string.
 * @param { boolean } [ getUnits.getYrs  =  false ] - Include years in the string.
 * @param { boolean } [ getUnits.getMos  =  false ] - Include months in the string.
 * @param { boolean } [ getUnits.getWks  =  false ] - Include weeks in the string.
 * @param { boolean } [ getUnits.getDays =   true ] - Include days in the string.
 * @param { boolean } [ getUnits.getHrs  =   true ] - Include hours in the string.
 * @param { boolean } [ getUnits.getMins =   true ] - Include minutes in the string.
 * @param { boolean } [ getUnits.getSecs =  false ] - Include seconds in the string.
 * @param { boolean } [ getUnits.getMs   =  false ] - Include remaining milliseconds.
 * @param { string }  [ outputMode       = 'long' ] - Use full word time units.
 * @param { boolean } [ debug            =  false ] - Toggles descriptive console.debug tracking reports.
 * @returns { string } The formatted duration string (ie: '3 days, 4 hours, and 12 minutes' or '3d4h12m').
 */
function getDuration( ms, getUnits = defaultUnits, outputMode = 'long', debug = false ) {
  try {
    if ( typeof ms !== 'number' || !Number.isFinite( ms ) ) { return '∅ms'; }
    if ( !isPlainObject( getUnits ) ) {
      switch ( arguments.length ) {
        case 2 : if ( typeof getUnits === 'boolean' ) { debug = getUnits; } else if ( typeof getUnits === 'string' ) { outputMode = getUnits; } break;
        case 3 : if ( typeof getUnits === 'string' && typeof outputMode === 'boolean' ) { debug = outputMode; outputMode = getUnits; }
      }
      getUnits = defaultUnits;
    }
    const useFull = !( outputMode && typeof outputMode === 'string' && outputMode.toLowerCase() === 'short' );
    let { getXs, getYrs, getMos, getWks, getDays, getHrs, getMins, getSecs, getMs } = getUnits;
    getXs = ( typeof getXs !== 'boolean' ? defaultUnits.getXs : getXs );
    getYrs = ( typeof getYrs !== 'boolean' ? defaultUnits.getYrs : getYrs );
    getMos = ( typeof getMos !== 'boolean' ? defaultUnits.getMos : getMos );
    getWks = ( typeof getWks !== 'boolean' ? defaultUnits.getWks : getWks );
    getDays = ( typeof getDays !== 'boolean' ? defaultUnits.getDays : getDays );
    getHrs = ( typeof getHrs !== 'boolean' ? defaultUnits.getHrs : getHrs );
    getMins = ( typeof getMins !== 'boolean' ? defaultUnits.getMins : getMins );
    getSecs = ( typeof getSecs !== 'boolean' ? defaultUnits.getSecs : getSecs );
    getMs = ( typeof getMs !== 'boolean' ? defaultUnits.getMs : getMs );

    if ( getXs || getYrs || getMos || getWks || getDays || getHrs || getMins || getSecs || getMs ) {
      var intDecades = 0, intYears = 0, intMonths = 0, intWeeks = 0, intDays = 0, intHours = 0, intMinutes = 0, intSeconds = 0;
      var totalSeconds = ( ms / 1000 );
      if ( getXs ) {
        intDecades = Math.floor( totalSeconds / 315569520 );
        totalSeconds %= 315569520;
        ms %= 315569520000;
      }
      if ( getYrs ) {
        intYears = Math.floor( totalSeconds / 31556952 );
        totalSeconds %= 31556952;
        ms %= 31556952000;
      }
      if ( getMos ) {
        intMonths = Math.floor( totalSeconds / 2629746 );
        totalSeconds %= 2629746;
        ms %= 2629746000;
      }
      if ( getWks ) {
        intWeeks = Math.floor( totalSeconds / 604800 );
        totalSeconds %= 604800;
        ms %= 604800000;
      }
      if ( getDays ) {
        intDays = Math.floor( totalSeconds / 86400 );
        totalSeconds %= 86400;
        ms %= 86400000;
      }
      if ( getHrs ) {
        intHours = Math.floor( totalSeconds / 3600 );
        totalSeconds %= 3600;
        ms %= 3600000;
      }
      if ( getMins ) {
        intMinutes = Math.floor( totalSeconds / 60 );
        ms %= 60000;
      }
      if ( getSecs ) {
        intSeconds = Math.floor( totalSeconds % 60 );
        if ( getMs ) { intSeconds += ( ms - ( intSeconds * 1000 ) ) / 1000; }
      }
      if ( debug ) {// Display integers figured out above
        const objIntegers = {
          intDecades: intDecades, intYears: intYears,
          intMonths: intMonths, intWeeks: intWeeks, intDays: intDays,
          intHours: intHours, intMinutes: intMinutes, intSeconds: intSeconds
        };
        console.debug( '%s integers: %o', modPath.path, objIntegers );//Use logger.js - when it's ready.
      }

      const result = [];
      if ( getXs && intDecades !== 0 ) { result.push( intDecades + ( useFull ? ' decade' + ( intDecades === 1 ? '' : 's' ) : 'D' ) ); }
      if ( getYrs && intYears !== 0 ) { result.push( intYears + ( useFull ? ' year' + ( intYears === 1 ? '' : 's' ) : 'y' ) ); }
      if ( getMos && intMonths !== 0 ) { result.push( intMonths + ( useFull ? ' month' + ( intMonths === 1 ? '' : 's' ) : 'M' ) ); }
      if ( getWks && intWeeks !== 0 ) { result.push( intWeeks + ( useFull ? ' week' + ( intWeeks === 1 ? '' : 's' ) : 'w' ) ); }
      if ( getDays && intDays !== 0 ) { result.push( intDays + ( useFull ? ' day' + ( intDays === 1 ? '' : 's' ) : 'd' ) ); }
      if ( getHrs && intHours !== 0 ) { result.push( intHours + ( useFull ? ' hour' + ( intHours === 1 ? '' : 's' ) : 'h' ) ); }
      if ( getMins && intMinutes !== 0 ) { result.push( intMinutes + ( useFull ? ' minute' + ( intMinutes === 1 ? '' : 's' ) : 'm' ) ); }
      if ( getSecs && intSeconds !== 0 ) { result.push( intSeconds + ( useFull ? ' second' + ( intSeconds === 1 ? '' : 's' ) : 's' ) ); }
      if ( debug ) { console.debug( '%s result array: %o', modPath.path, result ); }//Use logger.js - when it's ready.

      var strResult;
      switch ( result.length ) {
        case 0: strResult = ms + 'ms'; break;
        case 1: strResult = result[ 0 ]; break;
        case 2: strResult = result.join( ' and ' ); break;
        default:
          const lastIncrement = result.pop();
          strResult = result.join( ', ' ) + ', and ' + lastIncrement;
      }
      return strResult;
    }
    else { return ms + 'ms'; }
  }
  catch ( errObject ) { console.error( 'Uncaught error in %s:\n\t%s', modPath.path, errObject.stack ); }//Use logger.js - when it's ready.
};

module.exports = getDuration;
