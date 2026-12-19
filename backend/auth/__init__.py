"""Who is signed in. The token middleware puts the person on the request, and routes take them as `CurrentPerson`."""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str


def current_person(request: Request) -> Person:
    return request.state.person


CurrentPerson = Annotated[Person, Depends(current_person)]
