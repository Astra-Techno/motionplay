import { test } from '@playwright/test';
import { inventFigures, tool } from '../helpers/world';

test('invented customers and figures, which every page of the dashboard says of itself', () => {
  console.log(inventFigures().trim());
  tool('show');
});
