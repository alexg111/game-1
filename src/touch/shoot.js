// The phone's Shoot button: held down it is fire held down, and what comes of that is the weapon's business, as it is with a
// mouse. No DOM.

const OWED = 21; // ticks a tap waits for a weapon that is still recovering

export function createTrigger() {
  let down = false;
  let owed = 0;
  let fresh = false; // pressed since the last read: whatever the weapon was seen to do was not for this press
  return {
    press() { down = true; owed = OWED; fresh = true; },
    release() { down = false; },
    /** Once a tick. @param {boolean} took the weapon has taken the press: it has just gone off, or it is being drawn back */
    read(took) {
      if (took && !fresh) owed = 0;
      fresh = false;
      const fire = down || owed > 0;
      if (owed > 0) owed--;
      return fire;
    },
  };
}
