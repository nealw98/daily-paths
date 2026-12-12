import type { ModalProps } from "react-native";

/**
 * Every orientation, for every <Modal>'s supportedOrientations.
 *
 * On iOS a Modal without this is portrait-only, so opening one while the
 * app is sideways (the Duo's cover screen rotates freely, the inner screen
 * and iPad too) forces the whole app back to portrait underneath it. On the
 * closed Duo that rotation fought lib/orientation's own rule and left the
 * Reading unresponsive after the aA sheet opened.
 */
export const MODAL_ORIENTATIONS: ModalProps["supportedOrientations"] = [
  "portrait",
  "portrait-upside-down",
  "landscape-left",
  "landscape-right",
];
