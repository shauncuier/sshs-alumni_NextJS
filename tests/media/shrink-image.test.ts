import { describe, expect, it } from "vitest";
import { CONNECTION_LOST_MESSAGE, isNetworkError, shrinkTarget } from "@/lib/media/shrink-image";

describe("shrinking images in the browser before upload", () => {
  it("scales the long side down to the cap and keeps the shape", () => {
    expect(shrinkTarget(4000, 3000, { maxSide: 2400 })).toEqual({ width: 2400, height: 1800 });
    expect(shrinkTarget(3000, 4000, { maxSide: 2400 })).toEqual({ width: 1800, height: 2400 });
  });

  it("leaves images that are already small enough alone", () => {
    expect(shrinkTarget(2400, 1000, { maxSide: 2400 })).toBeNull();
    expect(shrinkTarget(800, 600, { maxSide: 2400 })).toBeNull();
  });

  it("never takes the short side below the minimum the server asks for", () => {
    // A very wide 4000 x 700 photo: 2400 on the long side would make it 420 high, under 600.
    expect(shrinkTarget(4000, 700, { maxSide: 2400, minSide: 600 })).toEqual({ width: 3429, height: 600 });
    // Already at the minimum: not touched at all.
    expect(shrinkTarget(5000, 600, { maxSide: 2400, minSide: 600 })).toBeNull();
  });

  it("refuses nonsense sizes", () => {
    expect(shrinkTarget(0, 100, { maxSide: 2400 })).toBeNull();
    expect(shrinkTarget(Number.NaN, 100, { maxSide: 2400 })).toBeNull();
  });
});

describe("telling a dropped connection from other errors", () => {
  it("recognises what browsers throw when the connection breaks", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true); // Chrome, Edge, Mi browser
    expect(isNetworkError(new TypeError("NetworkError when attempting to fetch resource."))).toBe(true); // Firefox
    expect(isNetworkError(new TypeError("Load failed"))).toBe(true); // Safari
    expect(isNetworkError(new TypeError("Network request failed"))).toBe(true);
  });

  it("leaves our own and other errors alone", () => {
    expect(isNetworkError(new Error("Failed to fetch"))).toBe(false);
    expect(isNetworkError(new TypeError("Cannot read properties of undefined"))).toBe(false);
    expect(isNetworkError("Failed to fetch")).toBe(false);
  });

  it("tells the member nothing is lost and what to do", () => {
    expect(CONNECTION_LOST_MESSAGE).toMatch(/connection/i);
    expect(CONNECTION_LOST_MESSAGE).toMatch(/try again|press .* again/i);
  });
});
