// Copyright Physics Playground Platform. All Rights Reserved.

#include "PhysicsSandboxScenarioActor.h"
#include "PhysicsSandboxImporter.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

APhysicsSandboxScenarioActor::APhysicsSandboxScenarioActor()
{
	PrimaryActorTick.bCanEverTick = true;
}

void APhysicsSandboxScenarioActor::BeginPlay()
{
	Super::BeginPlay();

	FString JsonContent;
	FString ResolvedPath = ProjectJsonPath;
	if (ResolvedPath.IsEmpty())
	{
		ResolvedPath = FPaths::ProjectContentDir() / TEXT("benchmark_cross_runtime.simproj");
	}

	if (FFileHelper::LoadFileToString(JsonContent, *ResolvedPath))
	{
		FSimProjectMetadata Metadata;
		TArray<FSimPhysicsBodyDef> Bodies;
		TArray<FSimColliderDef> Colliders;
		TArray<FSimConstraintDef> Constraints;
		FSimBenchmarkScenarioDef Scenario;
		FString ErrorMessage;

		if (UPhysicsSandboxImporter::ParseProjectJson(JsonContent, Metadata, Bodies, Colliders, Constraints, Scenario, ErrorMessage))
		{
			if (UPhysicsSandboxImporter::SpawnScenarioInWorld(GetWorld(), Metadata, Bodies, Colliders, Constraints, Scenario, SpawnedActors, SpawnedConstraints, ErrorMessage))
			{
				SpawnedBodyCount = SpawnedActors.Num();
				SpawnedConstraintCount = SpawnedConstraints.Num();
				TargetSteps = Scenario.Metrics.BenchmarkSteps > 0 ? Scenario.Metrics.BenchmarkSteps : 300;

				UE_LOG(LogTemp, Log, TEXT("Physics Sandbox Scenario '%s' successfully spawned: %d bodies, %d constraints"),
					*Scenario.Name, SpawnedBodyCount, SpawnedConstraintCount);
			}
			else
			{
				UE_LOG(LogTemp, Error, TEXT("Failed to spawn scenario: %s"), *ErrorMessage);
			}
		}
		else
		{
			UE_LOG(LogTemp, Error, TEXT("Failed to parse project JSON: %s"), *ErrorMessage);
		}
	}
	else
	{
		UE_LOG(LogTemp, Warning, TEXT("Could not load simulation project file at %s"), *ResolvedPath);
	}
}

void APhysicsSandboxScenarioActor::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (!bBenchmarkCompleted && SpawnedBodyCount > 0)
	{
		CurrentStep++;
		BenchmarkDurationSeconds += DeltaTime;

		if (CurrentStep >= TargetSteps)
		{
			bBenchmarkCompleted = true;
			UE_LOG(LogTemp, Log, TEXT("Physics Sandbox Benchmark complete! Steps: %d, Total Time: %.3f s, Avg Step: %.2f ms"),
				CurrentStep, BenchmarkDurationSeconds, (BenchmarkDurationSeconds / CurrentStep) * 1000.0f);
		}
	}
}
