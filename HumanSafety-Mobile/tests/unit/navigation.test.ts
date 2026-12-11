import { router } from "expo-router";
import { handleAndroidBack } from "@/components/navigation";

describe("handleAndroidBack", () => {
  beforeEach(() => {
    jest.mocked(router.canGoBack).mockReset();
    jest.mocked(router.back).mockClear();
  });

  it("pops the current screen when navigation history exists", () => {
    jest.mocked(router.canGoBack).mockReturnValue(true);

    expect(handleAndroidBack()).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("lets Android exit normally when already at the root screen", () => {
    jest.mocked(router.canGoBack).mockReturnValue(false);

    expect(handleAndroidBack()).toBe(false);
    expect(router.back).not.toHaveBeenCalled();
  });
});
