// swift-tools-version: 5.9
import PackageDescription

// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v15)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", exact: "8.7.2"),
        .package(name: "CapacitorApp", path: "../../../../_nm/@capacitor/app"),
        .package(name: "CapacitorHaptics", path: "../../../../_nm/@capacitor/haptics"),
        .package(name: "CapacitorPreferences", path: "../../../../_nm/@capacitor/preferences"),
        .package(name: "CapacitorSplashScreen", path: "../../../../_nm/@capacitor/splash-screen"),
        .package(name: "CapacitorStatusBar", path: "../../../../_nm/@capacitor/status-bar"),
        .package(name: "CapacitorShare", path: "../../../../_nm/@capacitor/share"),
        .package(name: "CapacitorLocalNotifications", path: "../../../../_nm/@capacitor/local-notifications")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorHaptics", package: "CapacitorHaptics"),
                .product(name: "CapacitorPreferences", package: "CapacitorPreferences"),
                .product(name: "CapacitorSplashScreen", package: "CapacitorSplashScreen"),
                .product(name: "CapacitorStatusBar", package: "CapacitorStatusBar"),
                .product(name: "CapacitorShare", package: "CapacitorShare"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications")
            ]
        )
    ]
)
