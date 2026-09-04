// Copyright Physics Playground Platform. All Rights Reserved.

using UnrealBuildTool;

public class PhysicsSandboxEditor : ModuleRules
{
	public PhysicsSandboxEditor(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = ModuleRules.PCHUsageMode.UseExplicitOrSharedPCHs;

		PublicDependencyModuleNames.AddRange(
			new string[]
			{
				"Core",
				"CoreUObject",
				"Engine",
				"UnrealEd",
				"Slate",
				"SlateCore",
				"PhysicsSandboxRuntime",
				"AssetTools"
			}
		);

		PrivateDependencyModuleNames.AddRange(
			new string[]
			{
				"EditorSubsystem",
				"Json",
				"JsonUtilities"
			}
		);
	}
}
