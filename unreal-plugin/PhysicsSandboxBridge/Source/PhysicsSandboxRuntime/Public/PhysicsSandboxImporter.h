// Copyright Physics Playground Platform. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"
#include "PhysicsSandboxTypes.h"
#include "PhysicsEngine/PhysicsConstraintComponent.h"
#include "PhysicsSandboxImporter.generated.h"

UCLASS(BlueprintType)
class PHYSICSSANDBOXRUNTIME_API UPhysicsSandboxImporter : public UObject
{
	GENERATED_BODY()

public:
	/**
	 * Parses a .simproj JSON string into the benchmark scenario definition
	 */
	UFUNCTION(BlueprintCallable, Category = "Physics Sandbox")
	static bool ParseProjectJson(
		const FString& JsonString,
		FSimProjectMetadata& OutMetadata,
		TArray<FSimPhysicsBodyDef>& OutBodies,
		TArray<FSimColliderDef>& OutColliders,
		TArray<FSimConstraintDef>& OutConstraints,
		FSimBenchmarkScenarioDef& OutScenario,
		FString& OutErrorMessage
	);

	/**
	 * Instantiates an entire benchmark scenario into the provided UWorld
	 */
	UFUNCTION(BlueprintCallable, Category = "Physics Sandbox")
	static bool SpawnScenarioInWorld(
		UWorld* World,
		const FSimProjectMetadata& Metadata,
		const TArray<FSimPhysicsBodyDef>& Bodies,
		const TArray<FSimColliderDef>& Colliders,
		const TArray<FSimConstraintDef>& Constraints,
		const FSimBenchmarkScenarioDef& Scenario,
		TMap<FString, AActor*>& OutSpawnedActors,
		TArray<UPhysicsConstraintComponent*>& OutSpawnedConstraints,
		FString& OutErrorMessage
	);
};
