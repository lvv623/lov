// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "E90Core",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "E90Core", targets: ["E90Core"])],
    targets: [
        .target(name: "E90Core"),
        .testTarget(name: "E90CoreTests", dependencies: ["E90Core"])
    ]
)
