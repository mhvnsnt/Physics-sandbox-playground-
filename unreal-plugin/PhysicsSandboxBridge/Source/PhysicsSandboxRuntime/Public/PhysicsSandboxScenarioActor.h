// Copyright Physics Playground Platform. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "PhysicsSandboxTypes.h"
#include "PhysicsSandboxScenarioActor.generated.h"

class UPhysicsConstraintComponent;

UCLASS()
class PHYSICSSANDBOXRUNTIME_API APhysicsSandboxScenarioActor : public AActor
{
	GENERATED_BODY()

public:
	APhysicsSandboxScenarioActor();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Physics Sandbox")
	FString ProjectJsonPath;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Physics Sandbox Telemetry")
	int32 SpawnedBodyCount = 0;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Physics Sandbox Telemetry")
	int32 SpawnedConstraintCount = 0;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Physics Sandbox Telemetry")
	float BenchmarkDurationSeconds = 0.0f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Physics Sandbox Telemetry")
	bool bBenchmarkCompleted = false;

protected:
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;

private:
	UPROPERTY()
	TMap<FString, AActor*> SpawnedActors;

	UPROPERTY()
	TArray<UPhysicsConstraintComponent*> SpawnedConstraints;

	int32 CurrentStep = 0;
	int32 TargetSteps = 300;
};
