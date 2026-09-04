// Copyright Physics Playground Platform. All Rights Reserved.

#include "PhysicsSandboxRuntimeModule.h"

#define LOCTEXT_NAMESPACE "FPhysicsSandboxRuntimeModule"

void FPhysicsSandboxRuntimeModule::StartupModule()
{
	UE_LOG(LogTemp, Log, TEXT("PhysicsSandboxRuntimeModule initialized. Ready for cross-runtime project parsing."));
}

void FPhysicsSandboxRuntimeModule::ShutdownModule()
{
	UE_LOG(LogTemp, Log, TEXT("PhysicsSandboxRuntimeModule shutdown."));
}

#undef LOCTEXT_NAMESPACE

IMPLEMENT_MODULE(FPhysicsSandboxRuntimeModule, PhysicsSandboxRuntime)
