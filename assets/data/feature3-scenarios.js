/* Real test-set participant scenarios for Slide 04 — "Captured in User-Chosen Daily Scenarios"
 * Participants: P28, P30, P33, P44, P60 (from NeurIPS public test set).
 * Categories follow the 14 official Ego-Introspect Scenario Categories (shortened on compact pills/cards,
 * full official category name shown on the expanded cluster badge).
 */
window.FEATURE3_SCENARIOS = {
  defaultScene: "Eating",
  scenes: [
    {
      id: "Eating",
      label: "Eating",
      official: "Eating",
      accent: "#ff7aa8",
      glow: "rgba(255, 122, 168, 0.24)",
      inFilterBar: true
    },
    {
      id: "Leisure",
      label: "Leisure & Events",
      official: "Leisure and Special Events",
      accent: "#2ee6b8",
      glow: "rgba(46, 230, 184, 0.22)",
      inFilterBar: true
    },
    {
      id: "Entertainment",
      label: "Entertainment",
      official: "Entertainment",
      accent: "#a97aff",
      glow: "rgba(169, 122, 255, 0.24)",
      inFilterBar: true
    },
    {
      id: "Outdoors",
      label: "Outdoors / Nature",
      official: "Outdoors / Gardening / Nature",
      accent: "#6ee787",
      glow: "rgba(110, 231, 135, 0.22)",
      inFilterBar: true
    },
    {
      id: "Transportation",
      label: "Transportation",
      official: "Transportation / Guide Environment",
      accent: "#38d2ff",
      glow: "rgba(56, 210, 255, 0.24)",
      inFilterBar: true
    },
    {
      id: "WorkStudy",
      label: "Work & Study",
      official: "Work and Study",
      accent: "#5cb8ff",
      glow: "rgba(92, 184, 255, 0.22)",
      inFilterBar: false
    },
    {
      id: "Sports",
      label: "Sports",
      official: "Sports",
      accent: "#f6c453",
      glow: "rgba(246, 196, 83, 0.22)",
      inFilterBar: false
    },
    {
      id: "CreativeArts",
      label: "Creative Arts",
      official: "Creative Arts / Performance",
      accent: "#ffb067",
      glow: "rgba(255, 176, 103, 0.22)",
      inFilterBar: false
    },
    {
      id: "Social",
      label: "Social Interaction",
      official: "Social Interaction / Communication",
      accent: "#e58cff",
      glow: "rgba(229, 140, 255, 0.22)",
      inFilterBar: false
    }
  ],
  participants: [
    {
      id: "P28",
      segments: [
        { scene: "WorkStudy",      sub: "Biology cell assay",     image: "./assets/homepage/page2_page4_scenarios/p28_lab.jpg" },
        { scene: "Transportation", sub: "Campus bike commute",    image: "./assets/homepage/page2_page4_scenarios/p28_bike.jpg" },
        { scene: "Sports",         sub: "Gym strength training",  image: "./assets/homepage/page2_page4_scenarios/p28_gym.jpg" }
      ]
    },
    {
      id: "P30",
      segments: [
        { scene: "CreativeArts",   sub: "Drum Tower photography", image: "./assets/hero-cards/images/bg-17.png" },
        { scene: "Leisure",        sub: "Shichahai Park walk",    image: "./assets/hero-cards/images/bg-18.png" },
        { scene: "Eating",         sub: "Hutong noodle dinner",   image: "./assets/hero-cards/images/bg-19.png" }
      ]
    },
    {
      id: "P33",
      segments: [
        { scene: "Leisure",        sub: "Art museum exhibition",  image: "./assets/homepage/page2_page4_scenarios/p33_museum.jpg" },
        { scene: "Eating",         sub: "Sanlitun fried chicken", image: "./assets/homepage/page2_page4_scenarios/p33_eating.jpg" },
        { scene: "Social",         sub: "Pet café with friends",  image: "./assets/homepage/page2_page3_video_frames/video_10315_11708_04.jpg" }
      ]
    },
    {
      id: "P44",
      segments: [
        { scene: "Entertainment",  sub: "Family card game",       image: "./assets/hero-cards/images/bg-8.png" },
        { scene: "Eating",         sub: "Home-cooked lunch",      image: "./assets/hero-cards/images/bg-9.png" },
        { scene: "Outdoors",       sub: "Countryside stroll",     image: "./assets/hero-cards/images/bg-10.png" }
      ]
    },
    {
      id: "P60",
      segments: [
        { scene: "Outdoors",       sub: "Campus spring blossoms", image: "./assets/homepage/page2_page4_scenarios/p60_blossoms.jpg" },
        { scene: "Transportation", sub: "Mall map wayfinding",    image: "./assets/homepage/page2_page4_scenarios/p60_wayfinding.jpg" },
        { scene: "Entertainment",  sub: "Switch gaming store",    image: "./assets/homepage/page2_page4_scenarios/p60_switch.jpg" }
      ]
    }
  ]
};
