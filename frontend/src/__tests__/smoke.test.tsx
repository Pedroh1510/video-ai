// frontend/src/__tests__/smoke.test.tsx
import { render } from "@testing-library/react";
import App from "../App";

test("app renders without crash", () => {
  const { container } = render(<App />);
  expect(container.querySelector("#app-root")).not.toBeNull();
});
