// Numbers the 3D and the 2D roof share (no three.js here, so the flat path stays light).
/** The north wind (الهوا البحري) blows the kite south: the kite flies towards this azimuth. */
export const KITE_AZ = 188;
/** The diorama keeps low altitudes true and squeezes high ones a little, so a high moon still fits the view. */
export const visAlt = alt => (alt <= 20 ? alt : 20 + (alt - 20) * 0.42);
