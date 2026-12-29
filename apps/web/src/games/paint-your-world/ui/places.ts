import forest from '../living/pictures/forest.jpg';
import garden from '../living/pictures/garden.jpg';
import pond from '../living/pictures/pond.jpg';
import underwater from '../living/pictures/underwater.jpg';
import rain from '../living/pictures/rain.jpg';
import fireflies from '../living/pictures/fireflies.jpg';
/** Small pictures of the places of a mode; one without its own shows the background of the mode. */
export const placePictures: Readonly<Record<string, string>> = {
  ...{ forest, garden, pond, underwater, rain, fireflies },
};
