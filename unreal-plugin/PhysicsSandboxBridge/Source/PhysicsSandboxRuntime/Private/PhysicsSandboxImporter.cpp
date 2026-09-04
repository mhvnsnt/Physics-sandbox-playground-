// Copyright Physics Playground Platform. All Rights Reserved.

#include "PhysicsSandboxImporter.h"
#include "PhysicsSandboxCoordinateBridge.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Components/BoxComponent.h"
#include "Components/SphereComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"

bool UPhysicsSandboxImporter::ParseProjectJson(
	const FString& JsonString,
	FSimProjectMetadata& OutMetadata,
	TArray<FSimPhysicsBodyDef>& OutBodies,
	TArray<FSimColliderDef>& OutColliders,
	TArray<FSimConstraintDef>& OutConstraints,
	FSimBenchmarkScenarioDef& OutScenario,
	FString& OutErrorMessage
)
{
	TSharedPtr<FJsonObject> RootObject;
	TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(JsonString);

	if (!FJsonSerializer::Deserialize(Reader, RootObject) || !RootObject.IsValid())
	{
		OutErrorMessage = TEXT("Failed to parse JSON string");
		return false;
	}

	// 1. Metadata
	const TSharedPtr<FJsonObject>* MetadataObj;
	if (RootObject->TryGetObjectField(TEXT("metadata"), MetadataObj))
	{
		OutMetadata.ProjectId = (*MetadataObj)->GetStringField(TEXT("projectId"));
		OutMetadata.ProjectName = (*MetadataObj)->GetStringField(TEXT("projectName"));
		OutMetadata.CoordinateSystem = (*MetadataObj)->GetStringField(TEXT("coordinateSystem"));
		OutMetadata.UnitScale = (*MetadataObj)->GetStringField(TEXT("unitScale"));
		OutMetadata.FixedTimeStep = (*MetadataObj)->GetNumberField(TEXT("fixedTimeStep"));
	}

	// 2. Physics Section
	const TSharedPtr<FJsonObject>* PhysicsObj;
	if (RootObject->TryGetObjectField(TEXT("physics"), PhysicsObj))
	{
		// Parse Colliders
		const TArray<TSharedPtr<FJsonValue>>* CollidersArray;
		if ((*PhysicsObj)->TryGetArrayField(TEXT("colliders"), CollidersArray))
		{
			for (const auto& Val : *CollidersArray)
			{
				TSharedPtr<FJsonObject> C = Val->AsObject();
				FSimColliderDef ColDef;
				ColDef.Id = C->GetStringField(TEXT("id"));
				ColDef.ShapeType = C->GetStringField(TEXT("shapeType"));

				const TSharedPtr<FJsonObject>* ParamsObj;
				if (C->TryGetObjectField(TEXT("shapeParams"), ParamsObj))
				{
					const TSharedPtr<FJsonObject>* BoxExtentsObj;
					if ((*ParamsObj)->TryGetObjectField(TEXT("boxExtents"), BoxExtentsObj))
					{
						ColDef.ShapeParams.BoxExtents.X = (*BoxExtentsObj)->GetNumberField(TEXT("x"));
						ColDef.ShapeParams.BoxExtents.Y = (*BoxExtentsObj)->GetNumberField(TEXT("y"));
						ColDef.ShapeParams.BoxExtents.Z = (*BoxExtentsObj)->GetNumberField(TEXT("z"));
					}
					if ((*ParamsObj)->HasField(TEXT("sphereRadius")))
					{
						ColDef.ShapeParams.SphereRadius = (*ParamsObj)->GetNumberField(TEXT("sphereRadius"));
					}
				}
				OutColliders.Add(ColDef);
			}
		}

		// Parse Bodies
		const TArray<TSharedPtr<FJsonValue>>* BodiesArray;
		if ((*PhysicsObj)->TryGetArrayField(TEXT("bodies"), BodiesArray))
		{
			for (const auto& Val : *BodiesArray)
			{
				TSharedPtr<FJsonObject> B = Val->AsObject();
				FSimPhysicsBodyDef BodyDef;
				BodyDef.Id = B->GetStringField(TEXT("id"));
				BodyDef.Name = B->GetStringField(TEXT("name"));
				BodyDef.BodyType = B->GetStringField(TEXT("bodyType"));
				BodyDef.Mass = B->GetNumberField(TEXT("mass"));
				BodyDef.LinearDamping = B->GetNumberField(TEXT("linearDamping"));
				BodyDef.AngularDamping = B->GetNumberField(TEXT("angularDamping"));

				const TArray<TSharedPtr<FJsonValue>>* ColIdsArray;
				if (B->TryGetArrayField(TEXT("colliderIds"), ColIdsArray))
				{
					for (const auto& ColVal : *ColIdsArray)
					{
						BodyDef.ColliderIds.Add(ColVal->AsString());
					}
				}
				OutBodies.Add(BodyDef);
			}
		}

		// Parse Constraints
		const TArray<TSharedPtr<FJsonValue>>* ConstraintsArray;
		if ((*PhysicsObj)->TryGetArrayField(TEXT("constraints"), ConstraintsArray))
		{
			for (const auto& Val : *ConstraintsArray)
			{
				TSharedPtr<FJsonObject> Joint = Val->AsObject();
				FSimConstraintDef ConstraintDef;
				ConstraintDef.Id = Joint->GetStringField(TEXT("id"));
				ConstraintDef.Name = Joint->GetStringField(TEXT("name"));
				ConstraintDef.Type = Joint->GetStringField(TEXT("type"));
				ConstraintDef.BodyAId = Joint->GetStringField(TEXT("bodyAId"));
				ConstraintDef.BodyBId = Joint->GetStringField(TEXT("bodyBId"));

				const TSharedPtr<FJsonObject>* PivotAObj;
				if (Joint->TryGetObjectField(TEXT("pivotA"), PivotAObj))
				{
					ConstraintDef.PivotA.X = (*PivotAObj)->GetNumberField(TEXT("x"));
					ConstraintDef.PivotA.Y = (*PivotAObj)->GetNumberField(TEXT("y"));
					ConstraintDef.PivotA.Z = (*PivotAObj)->GetNumberField(TEXT("z"));
				}

				const TSharedPtr<FJsonObject>* PivotBObj;
				if (Joint->TryGetObjectField(TEXT("pivotB"), PivotBObj))
				{
					ConstraintDef.PivotB.X = (*PivotBObj)->GetNumberField(TEXT("x"));
					ConstraintDef.PivotB.Y = (*PivotBObj)->GetNumberField(TEXT("y"));
					ConstraintDef.PivotB.Z = (*PivotBObj)->GetNumberField(TEXT("z"));
				}

				OutConstraints.Add(ConstraintDef);
			}
		}
	}

	// 3. Scenario Section
	const TArray<TSharedPtr<FJsonValue>>* ScenariosArray;
	if (RootObject->TryGetArrayField(TEXT("scenarios"), ScenariosArray) && ScenariosArray->Num() > 0)
	{
		TSharedPtr<FJsonObject> S = (*ScenariosArray)[0]->AsObject();
		OutScenario.Id = S->GetStringField(TEXT("id"));
		OutScenario.Name = S->GetStringField(TEXT("name"));
		OutScenario.Description = S->GetStringField(TEXT("description"));

		const TArray<TSharedPtr<FJsonValue>>* ObjectsArray;
		if (S->TryGetArrayField(TEXT("objects"), ObjectsArray))
		{
			for (const auto& Val : *ObjectsArray)
			{
				TSharedPtr<FJsonObject> O = Val->AsObject();
				FSimScenarioObjectDef ObjDef;
				ObjDef.Id = O->GetStringField(TEXT("id"));
				ObjDef.Name = O->GetStringField(TEXT("name"));
				if (O->HasField(TEXT("bodyId")))
				{
					ObjDef.BodyId = O->GetStringField(TEXT("bodyId"));
				}

				const TSharedPtr<FJsonObject>* XformObj;
				if (O->TryGetObjectField(TEXT("initialTransform"), XformObj))
				{
					const TSharedPtr<FJsonObject>* PosObj;
					if ((*XformObj)->TryGetObjectField(TEXT("position"), PosObj))
					{
						ObjDef.InitialTransform.Position.X = (*PosObj)->GetNumberField(TEXT("x"));
						ObjDef.InitialTransform.Position.Y = (*PosObj)->GetNumberField(TEXT("y"));
						ObjDef.InitialTransform.Position.Z = (*PosObj)->GetNumberField(TEXT("z"));
					}
					const TSharedPtr<FJsonObject>* RotObj;
					if ((*XformObj)->TryGetObjectField(TEXT("rotation"), RotObj))
					{
						ObjDef.InitialTransform.Rotation.X = (*RotObj)->GetNumberField(TEXT("x"));
						ObjDef.InitialTransform.Rotation.Y = (*RotObj)->GetNumberField(TEXT("y"));
						ObjDef.InitialTransform.Rotation.Z = (*RotObj)->GetNumberField(TEXT("z"));
						ObjDef.InitialTransform.Rotation.W = (*RotObj)->GetNumberField(TEXT("w"));
					}
				}
				OutScenario.Objects.Add(ObjDef);
			}
		}
	}

	return true;
}

bool UPhysicsSandboxImporter::SpawnScenarioInWorld(
	UWorld* World,
	const FSimProjectMetadata& Metadata,
	const TArray<FSimPhysicsBodyDef>& Bodies,
	const TArray<FSimColliderDef>& Colliders,
	const TArray<FSimConstraintDef>& Constraints,
	const FSimBenchmarkScenarioDef& Scenario,
	TMap<FString, AActor*>& OutSpawnedActors,
	TArray<UPhysicsConstraintComponent*>& OutSpawnedConstraints,
	FString& OutErrorMessage
)
{
	if (!World)
	{
		OutErrorMessage = TEXT("World pointer is null");
		return false;
	}

	const bool bIsWebCoord = (Metadata.CoordinateSystem == TEXT("Y_UP_RIGHT_HANDED"));

	// Index colliders by ID
	TMap<FString, FSimColliderDef> ColliderMap;
	for (const auto& Col : Colliders)
	{
		ColliderMap.Add(Col.Id, Col);
	}

	// Index bodies by ID
	TMap<FString, FSimPhysicsBodyDef> BodyMap;
	for (const auto& Body : Bodies)
	{
		BodyMap.Add(Body.Id, Body);
	}

	// 1. Spawn Scenario Objects as Physics Actors
	for (const auto& ObjDef : Scenario.Objects)
	{
		if (ObjDef.BodyId.IsEmpty() || !BodyMap.Contains(ObjDef.BodyId))
		{
			continue;
		}

		const FSimPhysicsBodyDef& Body = BodyMap[ObjDef.BodyId];

		// Calculate world transform in Unreal coordinates
		FVector SpawnLocation;
		FQuat SpawnRotation;
		if (bIsWebCoord)
		{
			SpawnLocation = PhysicsSandboxBridge::WebToUnrealVector(
				ObjDef.InitialTransform.Position.X,
				ObjDef.InitialTransform.Position.Y,
				ObjDef.InitialTransform.Position.Z
			);
			SpawnRotation = PhysicsSandboxBridge::WebToUnrealQuat(
				ObjDef.InitialTransform.Rotation.X,
				ObjDef.InitialTransform.Rotation.Y,
				ObjDef.InitialTransform.Rotation.Z,
				ObjDef.InitialTransform.Rotation.W
			);
		}
		else
		{
			SpawnLocation = ObjDef.InitialTransform.Position.ToFVector();
			SpawnRotation = ObjDef.InitialTransform.Rotation.ToFQuat();
		}

		FActorSpawnParameters SpawnParams;
		SpawnParams.Name = FName(*ObjDef.Name);
		AActor* NewActor = World->SpawnActor<AActor>(AActor::StaticClass(), SpawnLocation, SpawnRotation.Rotator(), SpawnParams);

		if (!NewActor)
		{
			continue;
		}

		// Attach Primary Collision Component
		UPrimitiveComponent* RootPrim = nullptr;
		if (Body.ColliderIds.Num() > 0 && ColliderMap.Contains(Body.ColliderIds[0]))
		{
			const FSimColliderDef& Col = ColliderMap[Body.ColliderIds[0]];
			if (Col.ShapeType == TEXT("SPHERE"))
			{
				USphereComponent* SphereComp = NewObject<USphereComponent>(NewActor, FName(*(ObjDef.Name + TEXT("_Sphere"))));
				float Radius = Col.ShapeParams.SphereRadius * (bIsWebCoord ? PhysicsSandboxBridge::UE_SCALE_CM : 1.0f);
				SphereComp->SetSphereRadius(Radius);
				RootPrim = SphereComp;
			}
			else // Default to Box
			{
				UBoxComponent* BoxComp = NewObject<UBoxComponent>(NewActor, FName(*(ObjDef.Name + TEXT("_Box"))));
				FVector Extents = Col.ShapeParams.BoxExtents.ToFVector();
				if (bIsWebCoord)
				{
					Extents = FVector(Extents.Z * PhysicsSandboxBridge::UE_SCALE_CM, Extents.X * PhysicsSandboxBridge::UE_SCALE_CM, Extents.Y * PhysicsSandboxBridge::UE_SCALE_CM);
				}
				BoxComp->SetBoxExtent(Extents);
				RootPrim = BoxComp;
			}
		}

		if (RootPrim)
		{
			NewActor->SetRootComponent(RootPrim);
			RootPrim->RegisterComponent();

			// Configure Chaos Physics Body
			const bool bSimulatePhysics = (Body.BodyType == TEXT("DYNAMIC"));
			RootPrim->SetSimulatePhysics(bSimulatePhysics);
			if (bSimulatePhysics)
			{
				RootPrim->SetMassOverrideInKg(NAME_None, Body.Mass, true);
				RootPrim->SetLinearDamping(Body.LinearDamping);
				RootPrim->SetAngularDamping(Body.AngularDamping);
				RootPrim->SetCollisionProfileName(TEXT("PhysicsActor"));
			}
			else
			{
				RootPrim->SetCollisionProfileName(TEXT("BlockAll"));
			}
		}

		OutSpawnedActors.Add(Body.Id, NewActor);
	}

	// 2. Instantiate Physics Constraints
	for (const auto& Joint : Constraints)
	{
		AActor** ActorAPtr = OutSpawnedActors.Find(Joint.BodyAId);
		AActor** ActorBPtr = OutSpawnedActors.Find(Joint.BodyBId);

		if (!ActorAPtr || !ActorBPtr || !(*ActorAPtr) || !(*ActorBPtr))
		{
			continue;
		}

		AActor* ActorA = *ActorAPtr;
		AActor* ActorB = *ActorBPtr;

		UPhysicsConstraintComponent* ConstraintComp = NewObject<UPhysicsConstraintComponent>(ActorA, FName(*Joint.Name));
		if (ConstraintComp)
		{
			ConstraintComp->RegisterComponent();
			ConstraintComp->AttachToComponent(ActorA->GetRootComponent(), FAttachmentTransformRules::KeepRelativeTransform);

			// Setup constraint actors
			ConstraintComp->SetConstrainedComponents(
				Cast<UPrimitiveComponent>(ActorA->GetRootComponent()),
				NAME_None,
				Cast<UPrimitiveComponent>(ActorB->GetRootComponent()),
				NAME_None
			);

			// Configure hinge / revolute limit
			if (Joint.Type == TEXT("REVOLUTE_HINGE"))
			{
				ConstraintComp->SetAngularSwing1Limit(ACM_Free, 0.0f);
				ConstraintComp->SetAngularSwing2Limit(ACM_Locked, 0.0f);
				ConstraintComp->SetAngularTwistLimit(ACM_Locked, 0.0f);
			}

			OutSpawnedConstraints.Add(ConstraintComp);
		}
	}

	return true;
}
