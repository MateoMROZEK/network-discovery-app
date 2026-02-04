module.exports = {
  packagerConfig: {
    icon: "renderer/assets/icon", // ton .ico
    executableName: "NetworkDiscovery",

    // Compacter le code dans un app.asar
    asar: {
      // Dépaqueter les modules natifs si besoin
      unpackDir: "node_modules/**/{*.node,build/Release/**}"
    },

    // Nettoyer ce qui ne sert pas
    prune: true,
    ignore: [
      /\.git($|\/)/,
      /node_modules\/\.bin/,
      /tests?($|\/)/,
      /.*\.md$/,
      /docs?($|\/)/,
      /scripts?($|\/)/,
      /src\/.*\.ts$/,
      /\.github($|\/)/
    ]
  },
  makers: [
    {
      name: "@electron-forge/maker-squirrel",
      config: {
        name: "network_discovery",
        authors: "Mateo MROZEK (z3k.dev)",
        setupIcon: "renderer/assets/icon.ico",
        setupExe: "NetworkDiscovery-Setup.exe",
        description: "Outil de découverte réseau personnalisé",
        requireElevation: true
      }
    }
  ]
};
