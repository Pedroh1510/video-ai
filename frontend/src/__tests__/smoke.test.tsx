// frontend/src/__tests__/smoke.test.tsx
import { render } from "@testing-library/react";
import App from "../App";

test("app renders without crash", () => {
  render(<App />);
  expect(document.body).toBeTruthy();
});
