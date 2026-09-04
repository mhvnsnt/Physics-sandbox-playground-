// Copyright Physics Playground Platform. All Rights Reserved.

#include "PhysicsSandboxProjectFactory.h"
#include "PhysicsSandboxTypes.h"
#include "PhysicsSandboxImporter.h"

UPhysicsSandboxProjectFactory::UPhysicsSandboxProjectFactory()
{
	bCreateNew = false;
	bEditAfterNew = true;
	bEditorImport = true;
	bText = true;

	SupportedClass = UObject::StaticClass();
	Formats.Add(TEXT("simproj;Physics Sandbox Project"));
	Formats.Add(TEXT("json;Physics Sandbox JSON"));
}

bool UPhysicsSandboxProjectFactory::FactoryCanImport(const FString& Filename)
{
	return Filename.EndsWith(TEXT(".simproj")) || Filename.EndsWith(TEXT(".json"));
}

UObject* UPhysicsSandboxProjectFactory::FactoryCreateText(
	UClass* InClass,
	UObject* InParent,
	FName InName,
	EObjectFlags Flags,
	UObject* Context,
	const TCHAR* Type,
	const TCHAR*& Buffer,
	const TCHAR* BufferEnd,
	FFeedbackContext* Warn
)
{
	const FString JsonString(BufferEnd - Buffer, Buffer);

	FSimProjectMetadata Metadata;
	TArray<FSimPhysicsBodyDef> Bodies;
	TArray<FSimColliderDef> Colliders;
	TArray<FSimConstraintDef> Constraints;
	FSimBenchmarkScenarioDef Scenario;
	FString ErrorMessage;

	if (UPhysicsSandboxImporter::ParseProjectJson(JsonString, Metadata, Bodies, Colliders, Constraints, Scenario, ErrorMessage))
	{
		UE_LOG(LogTemp, Log, TEXT("Successfully imported Physics Sandbox Project: %s (Bodies: %d, Colliders: %d, Constraints: %d)"),
			*Metadata.ProjectName, Bodies.Num(), Colliders.Num(), Constraints.Num());
	}
	else
	{
		UE_LOG(LogTemp, Error, TEXT("Failed to import Physics Sandbox Project: %s"), *ErrorMessage);
	}

	return nullptr;
}
